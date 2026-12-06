import pandas as pd

def top_three_salaries(employee: pd.DataFrame, department: pd.DataFrame) -> pd.DataFrame:
    employee["ranked"]=employee.groupby("departmentId")["salary"].rank(ascending=False,method="dense")
    df =pd.merge(employee ,department , how="inner" , left_on="departmentId" , right_on="id", indicator=True )
    df=df.loc[df["ranked"]<=3, ["name_y" ,"name_x" ,"salary"]].rename(columns={"name_y":"Department","name_x": "Employee"})
    return df
