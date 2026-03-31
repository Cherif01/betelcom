import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PermissionEtCommissionComponent } from './permission-et-commission.component';

describe('PermissionEtCommissionComponent', () => {
  let component: PermissionEtCommissionComponent;
  let fixture: ComponentFixture<PermissionEtCommissionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PermissionEtCommissionComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PermissionEtCommissionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
